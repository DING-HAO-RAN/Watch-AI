#requires -Version 7
$ErrorActionPreference='Stop'
$models=(Invoke-WebRequest 'https://models.dev/api.json').Content | ConvertFrom-Json -AsHashtable
$legacy=(Invoke-WebRequest 'https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json').Content | ConvertFrom-Json -AsHashtable
$exchange=Invoke-RestMethod 'https://open.er-api.com/v6/latest/USD'
$usd=$exchange.rates.CNY
if(!($usd -gt 0)){throw 'Missing CNY exchange rate'}
$rates=@{}
function Get-TokenPrices($p){
    @(($p.cache_read ?? $p.input),$p.input,$p.output,($p.cache_write ?? $p.input))
}
foreach($source in 'openai','anthropic','google','deepseek','moonshotai-cn','zhipuai','minimax-cn','xiaomi','xai','mistral','cohere','perplexity','stepfun','tencent-tokenhub','alibaba-cn','volcengine','moonshotai','minimax','alibaba','openrouter'){
    foreach($m in $models[$source].models.Values){
        $id=$m.id.ToLowerInvariant()
        if($source -eq 'openrouter'){
            if($id -notmatch '^(openai|anthropic|google|deepseek|moonshotai|tencent|qwen|z-ai|minimax|x-ai|mistralai|bytedance|xiaomi|stepfun|meta-llama)/([^:]+)$'){continue}
            $id=$Matches[2]
        }
        $p=$m.cost
        if($rates.ContainsKey($id) -or $null -eq $p.input -or $null -eq $p.output -or $m.modalities.output -notcontains 'text'){continue}
        $row=@(Get-TokenPrices $p)
        foreach($tier in $p.tiers){
            if($tier.tier.type -eq 'context' -and $null -ne $tier.input -and $null -ne $tier.output){
                $row+=,@($tier.tier.size; Get-TokenPrices $tier)
            }
        }
        $rates[$id]=$row
    }
}
foreach($key in $legacy.Keys){
    if($key -notmatch '^(gemini/|deepseek/|anthropic/|openai/)?((gpt-|o[134]($|-)|claude-|gemini-|deepseek-)[^/]+)$'){continue}
    $id=$Matches[2].ToLowerInvariant()
    $p=$legacy[$key]
    if($rates.ContainsKey($id) -or $p.mode -notin 'chat','responses' -or $null -eq $p.output_cost_per_token -or $null -eq $p.input_cost_per_token){continue}
    $rates[$id]=@(($p.cache_read_input_token_cost ?? $p.input_cost_per_token),$p.input_cost_per_token,$p.output_cost_per_token,($p.cache_creation_input_token_cost ?? $p.input_cost_per_token)) | ForEach-Object {[math]::Round($_*1e6,8)}
}
$lines=foreach($id in ($rates.Keys|Sort-Object)){
    '  '+(ConvertTo-Json $id -Compress)+': '+(ConvertTo-Json -InputObject $rates[$id] -Depth 6 -Compress)+','
}
@("// USD per million tokens: cached, input, output, cache write, then context tiers.","const usdCny = $usd","const apiRates = {",$lines,'}') | Set-Content "$PSScriptRoot/../app/assets/rates.js" -Encoding utf8
